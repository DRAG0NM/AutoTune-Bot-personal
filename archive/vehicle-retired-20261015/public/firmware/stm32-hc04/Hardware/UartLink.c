#include "UartLink.h"
#include "AutoTune.h"
#include <string.h>

typedef struct {
    char tx[256];
    volatile uint16_t head, tail;
    USART_TypeDef *uart;
} Link;
static Link links[2];

void UartLink_Init(uint8_t port, USART_TypeDef *uart)
{
    Link *link = &links[port - 1];
    link->uart = uart;
    link->head = link->tail = 0;
}

int UartLink_Send(uint8_t port, const char *text)
{
    Link *link = &links[port - 1];
    size_t length = strlen(text), i;
    uint32_t lock = AT_Lock();
    unsigned freeSpace = (link->tail - link->head - 1u) & 255u;
    if (length > freeSpace) { AT_Unlock(lock); return 0; }
    for (i = 0; i < length; ++i) {
        link->tx[link->head] = text[i];
        link->head = (link->head + 1u) & 255u;
    }
    USART_ITConfig(link->uart, USART_IT_TXE, ENABLE);
    AT_Unlock(lock);
    return 1;
}

void UartLink_IRQHandler(uint8_t port, USART_TypeDef *uart)
{
    Link *link = &links[port - 1];
    uint16_t status = uart->SR;
    if (status & (USART_FLAG_RXNE | USART_FLAG_ORE | USART_FLAG_FE | USART_FLAG_NE | USART_FLAG_PE)) {
        uint8_t byte = (uint8_t)uart->DR; /* SR then DR clears receive/error flags. */
        if (status & (USART_FLAG_ORE | USART_FLAG_FE | USART_FLAG_NE | USART_FLAG_PE))
            AT_RxError(port);
        else AT_RxByte(port, byte);
    }
    if (USART_GetITStatus(uart, USART_IT_TXE) == SET) {
        if (link->tail == link->head) USART_ITConfig(uart, USART_IT_TXE, DISABLE);
        else {
            uart->DR = (uint8_t)link->tx[link->tail];
            link->tail = (link->tail + 1u) & 255u;
        }
    }
}
